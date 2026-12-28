import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {hasCoordinates} from '@/lib/placeCoordinates';

// The caller supplies already-authorized memories, never the full catalog.
// Multiple check-ins can produce several postcards, but only one map pin.
export type Memory={day:string;place:CatalogPlace};
type Point={id:string;name:string;album:string;lat:number;lon:number};
type Group={key:string;label:string;count:number};
export type Filters={year?:string;country?:string;album?:string};

function canonical(value:string){
  return value.trim().normalize('NFC').replace(/\s+/g,' ').toLowerCase();
}

function country(place:CatalogPlace,names:Intl.DisplayNames){
  const code=place.countryCode?.toUpperCase();
  const vn=['Miền Bắc','Miền Trung','Miền Nam'].includes(place.region);
  const key=code && /^[A-Z]{2}$/.test(code)?code:vn?'VN':undefined;
  const name=place.country?.trim();
  if(key)return {key,label:names.of(key)??name??key};
  if(name)return {key:canonical(name),label:name};
}

function increment(groups:Map<string,Group>,key:string,label:string){
  const prior=groups.get(key);
  if(prior)prior.count++;
  else groups.set(key,{key,label,count:1});
}

export function passportSummary<T extends Memory>(rows:readonly T[],filters:Filters,en:boolean){
  const locale=en?'en':'vi';
  const labels=new Intl.DisplayNames(locale,{type:'region',fallback:'none'});
  const years=[...new Set(rows.map(row=>row.day.slice(0,4)).filter(year=>/^\d{4}$/.test(year)))].sort().reverse();
  const year=filters.year && years.includes(filters.year)?filters.year:'';
  const scope=rows.filter(row=>!year || row.day.startsWith(year+'-')).sort((a,b)=>b.day.localeCompare(a.day));
  const regions=new Map<string,Group>();
  const annualPlaces=new Set<string>();
  const annualAlbums=new Set<string>();
  const entries=scope.map(row=>{
    const {place}=row;
    const nation=country(place,labels);
    const town=place.destination.trim();
    const album=town?JSON.stringify([nation?.key,canonical(town)]):'';
    if(nation)increment(regions,nation.key,nation.label);
    if(album)annualAlbums.add(album);
    annualPlaces.add(place.id);
    return {row,nation,album,town};
  });
  const region=filters.country && regions.has(filters.country)?filters.country:'';
  const albums=new Map<string,Group>();
  const points=new Map<string,Point>();
  const subset=entries.filter(({nation})=>!region||nation?.key===region);
  for(const {row,nation,album,town} of subset){
    const place=row.place;
    const label=nation && !region && regions.size>1 && canonical(town)!==canonical(nation.label)
      ? town+' · '+nation.label:town;
    if(album)increment(albums,album,label);
    if(!points.has(place.id) && hasCoordinates(place.coordinates)){
      const [lat,lon]=place.coordinates;
      points.set(place.id,{id:place.id,name:place.name,lat,lon,album});
    }
  }
  const album=filters.album && albums.has(filters.album)?filters.album:'';
  const displayed=subset.filter(entry=>!album || entry.album===album).map(item=>item.row);
  const pins=[...points.values()].filter(p=>!album || p.album===album);
  const compare=(a:Group,b:Group)=>a.label.localeCompare(b.label,locale);
  return {
    year,region,album,years,countries:[...regions.values()].sort(compare),albums:[...albums.values()].sort(compare),
    displayed,pins,missing:new Set(displayed.filter(entry=>!points.has(entry.place.id)).map(entry=>entry.place.id)).size,
    stats:{countries:regions.size,destinations:annualAlbums.size,places:annualPlaces.size,cards:entries.length},
  };
}

// Find the smallest longitude arc that contains all stamps. Samoa and Fiji
// should stay adjacent even though one uses negative longitudes.
function arc(points:Point[]){
  const values=points.map(p=>p.lon).sort((a,b)=>a-b);
  let gap=0,start=values[0];
  for(let i=0;i<values.length;i++){
    const next=values[i+1]??values[0]+360;
    if(next-values[i]>gap){gap=next-values[i];start=next;}
  }
  const span=360-gap;
  return {span,center:((start+span/2+540)%360)-180};
}

type Cluster={x:number;y:number;members:Point[]};
export function passportMap(points:Point[],width:number,height:number,world:boolean){
  if(!points.length)return {clusters:[],viewBox:'-1800 -900 3600 1800'};
  const {span,center}=arc(points);
  const latitudes=points.map(p=>p.lat);
  const north=Math.max(...latitudes),south=Math.min(...latitudes);
  // Reserve a full touch target at all four edges, including at ±180°.
  const w=Math.max(1,width-48),h=Math.max(1,height-48);
  const wide=Math.min(w/360,h/180);
  const fit=Math.min(w/Math.max(span,15),h/Math.max(north-south,10));
  const scale=world?wide:fit;
  const middle=world?0:center;
  const latitude=world?0:(north+south)/2;
  const left=middle-width/(2*scale),top=-latitude-height/(2*scale);
  const clusters:Cluster[]=[];
  for(const point of points){
    const lng=world?point.lon:point.lon-360*Math.round((point.lon-middle)/360);
    const x=(lng-left)*scale,y=(-point.lat-top)*scale;
    const cluster=clusters.find(b=>Math.abs(b.x-x)<44 && Math.abs(b.y-y)<44);
    if(cluster)cluster.members.push(point);
    else clusters.push({x,y,members:[point]});
  }
  return {clusters,viewBox:[left,top,width/scale,height/scale].map(value=>value*10).join(' ')};
}
