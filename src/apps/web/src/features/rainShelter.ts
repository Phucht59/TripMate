import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {hasCoordinates} from '@/lib/placeCoordinates';

// Rank catalog options locally, from the stop pin only. No device location,
// routing request, opening-hour assumptions or forecast is needed.
export function rainShelter(places:readonly CatalogPlace[],stop:{placeId:string|null;coordinates?:[number,number]|null}){
  const origin=places.find(place=>place.id===stop.placeId);
  const pin=stop.coordinates??origin?.coordinates;
  if(!hasCoordinates(pin))return;
  const radians=Math.PI/180;
  let nearest:CatalogPlace|undefined;
  let limit=Math.sin(5000/(2*6371000))**2;
  for(const candidate of places){
    const point=candidate.coordinates;
    if(!hasCoordinates(point) || candidate.id===stop.placeId ||
      (origin?.destination && origin.destination!==candidate.destination) ||
      (candidate.category!=='Cà phê' && !/^Bảo tàng\s/i.test(candidate.name)))continue;
    const distance=Math.sin((point[0]-pin[0])*radians/2)**2+
      Math.cos(pin[0]*radians)*Math.cos(point[0]*radians)*Math.sin((point[1]-pin[1])*radians/2)**2;
    if(distance<limit){nearest=candidate;limit=distance}
  }
  return nearest;
}
