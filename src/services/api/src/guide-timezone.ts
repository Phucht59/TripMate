import type {Place} from './catalog.ts';
import {searchCities} from './world-cities.ts';
import {foldLabel} from './world-text.ts';

// Older editions have no zone. Resolve from a published stop only. A free-text
// destination or an unrelated city with the same name is not a reliable clock.
export function guideZone(place?:Pick<Place,'region'|'destination'|'countryCode'|'coordinates'|'timezone'>) {
  if(!place)return;
  if(place.timezone)return place.timezone;
  if(place.region!=='Quốc tế')return 'Asia/Ho_Chi_Minh';
  if(!place.coordinates || !place.countryCode)return;
  const [lat,lng]=place.coordinates;
  const name=foldLabel(place.destination);
  const zones=new Set(searchCities(place.destination).flatMap(city=>{
    if(!city.timezone || !city.coordinates || city.countryCode!==place.countryCode || foldLabel(city.name)!==name)return [];
    return Math.hypot(lat-city.coordinates[0],lng-city.coordinates[1])<0.35?[city.timezone]:[];
  }));
  return zones.size===1?[...zones][0]:undefined;
}
