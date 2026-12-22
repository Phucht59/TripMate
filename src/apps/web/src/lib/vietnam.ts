// Derived from GeoNames VN, CC BY 4.0. See scripts/build-vn-places.py.
import { searchText } from '@tripmate/api-contract/search';
import raw from './vnPlaces.json';

const aliases: Record<number,string[]> = {
  1566083:['sai gon','saigon','tphcm','hcm','ho chi minh city'],1581130:['hanoi'],1568043:['sapa'],
  1568574:['qui nhon'],1583992:['danang'],1584071:['dalat'],1580541:['hoian'],8531735:['phuquoc'],
};

// GeoNames lists these Huế landmarks in English. Keep those spellings
// searchable while using the local name in suggestions and photo labels.
const landmarkNames = new Map([[11790585,'Đại Nội'],[11790588,'Chùa Thiên Mụ']]);

export const destinations = (raw as [number,string,string,number,number,number?][]).map(([id,original,area,lat,lon,populated])=>{
  const name = landmarkNames.get(id) ?? original;
  const terms = [searchText(name), ...(name === original ? aliases[id] ?? [] : [searchText(original)])];
  return {id,name,area,lat,lon,populated:!!populated,terms,region:searchText(area)};
});

// Resolve names against the full local index, including matches outside
// the current region or the first page of suggestions.
const firstAreas = new Map<string,string>();
const ambiguous = new Set<string>();
for (const place of destinations) {
  const key = place.terms[0];
  if (!firstAreas.has(key)) firstAreas.set(key,place.region);
  else if (firstAreas.get(key)!==place.region) ambiguous.add(key);
}
export function destinationLabel(place: typeof destinations[number]) {
  return ambiguous.has(place.terms[0]) && place.name!==place.area ? place.name+', '+place.area : place.name;
}

const alternateNames = destinations.flatMap(place =>
  place.terms.slice(1).map(alias => ({alias, town:place.terms[0], landmarkRegion:landmarkNames.has(place.id) ? place.region : undefined})));

export function venueNearAlias(words: string) {
  for (const {alias,town,landmarkRegion} of alternateNames) {
    if (landmarkRegion) {
      if (words === alias || words === alias+' '+landmarkRegion || words === landmarkRegion+' '+alias)
        return {town:landmarkRegion,venue:town};
      continue;
    }
    if (words === alias) return {town,venue:''};
    if (words.startsWith(alias+' ')) return {town,venue:words.slice(alias.length+1)};
    if (words.endsWith(' '+alias)) return {town,venue:words.slice(0,-alias.length-1)};
  }
}

// Recognize the same town and province that the picker inserts. Only
// consume a complete pair at an edge, preserving every other address part.
export function typedLocality(query: string) {
  if (!query.includes(',')) return;
  const parts = searchText(query).split(/\s*,\s*/);
  if (parts.some(part => !part)) return;
  for (const start of [0, parts.length - 2]) {
    const town = parts[start];
    const region = parts[start + 1];
    const match = town !== region && destinations.find(d => d.terms.includes(town) && d.region === region);
    if (match) {
      // A landmark is the venue itself. Never discard extra address parts.
      if (landmarkNames.has(match.id)) return parts.length === 2 ? {town:region, venue:match.terms[0]} : undefined;
      return { town:match.terms[0], venue: (start ? parts.slice(0, start) : parts.slice(2)).join(' ') };
    }
  }
}

export function findDestinations(query:string, region='',limit=4) {
  const search = searchText(query);
  if (search.length<2) return [];
  const filter = searchText(region);
  const ranked = [];
  for (const place of destinations) {
    if (filter && !place.terms.includes(filter) && place.region!==filter) continue;
    const rank = place.terms.includes(search) ? 0 : place.terms.some(t=>t.startsWith(search)) ? 1 :
      place.terms.some(t=>t.includes(' '+search) || (t+' '+place.region).includes(search)) ? 2 : 3;
    if (rank < 3) ranked.push({place,rank});
  }
  return ranked.sort((a,b)=>a.rank-b.rank).slice(0,limit).map(item=>item.place);
}

const regions = new Set(destinations.map(place => place.region));

// A coarse fix may name only a province. Offer towns represented in the
// current catalog, never infer which town or venue the reader is near.
export function catalogTowns(region: string, places: readonly {destination?:string}[]) {
  const term = searchText(region);
  if (!regions.has(term) || !places.length) return [];
  const towns = new Set(places.map(place => searchText(place.destination ?? '')).filter(Boolean));
  const labels = new Set<string>();
  for (const place of destinations) {
    if (place.region === term && place.terms[0] !== term && towns.has(place.terms[0])) {
      labels.add(place.name + ', ' + place.area);
      if (labels.size === 3) break;
    }
  }
  return [...labels];
}

// Match locally. Return an approximate label only, never coordinates or a guessed venue ID.
export function nearbyLabel(latitude:number, longitude:number, accuracy=0) {
  if (![latitude,longitude,accuracy].every(Number.isFinite) || latitude<7 || latitude>24 ||
      longitude<101 || longitude>118 || accuracy<0 || accuracy>3000) return;
  let best: typeof destinations[number] | undefined;
  let distance=8;
  const longitudeScale=111.32*Math.cos(latitude*Math.PI/180);
  for(const place of destinations){
    const km=Math.hypot((place.lat-latitude)*111.32,(place.lon-longitude)*longitudeScale);
    if(km<distance){best=place;distance=km;}
  }
  if(!best) return;
  // A town can describe the surrounding area. A specific landmark
  // requires a close and accurate fix, including the uncertainty radius.
  const range = distance + accuracy/1000;
  if (best.name === best.area || range > 2) return best.area;
  if (!best.populated && (accuracy > 200 || range > 0.3)) return best.area;
  return best.name+', '+best.area;
}
