import {WorldSearch} from './WorldSearch';
import type {CatalogPlace} from './PlacePicker';
import { useTranslate } from '@/lib/language';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ArrowUpRight, Search } from 'lucide-react';
import { endpoint } from '@/lib/api';
import { useDestinationDirectory } from '@/lib/useDestinationDirectory';

type Props = {
  worldPick?: (place:CatalogPlace)=>void; query: string; area?: string; fallback?: ReactNode; pick?: (name:string,point:[number,number])=>void;
};

export function DestinationMatches({query, area, fallback, pick, worldPick}:Props) {
  const t = useTranslate();
  const {directory,term,enabled}=useDestinationDirectory(query);
  const international=pick && <WorldSearch compact query={query} onPick={worldPick??(place=>pick(place.name,place.coordinates!))}/>;
  if(!enabled || !directory) return international ?? fallback;
  const results=directory.findDestinations(term,area,pick?3:5);
  if(pick && results[0] && directory.destinationLabel(results[0])===query) return null;
  if(!results.length) return international ?? fallback;
  return <><section className="tm-geo" aria-label={t("Địa danh Việt Nam")}>
    {results.map(place=>{
      const label=directory.destinationLabel(place);
      const text=<><MapPin size={18}/><span>{place.name}<small>{place.area===place.name?t("Việt Nam"):place.area}</small></span></>;
      return <div className="tm-geo-row" key={place.id}>
        {pick ? <button type="button" onClick={()=>pick(label,[place.lat,place.lon])}>{text}</button>
          : <Link state={{ fromExplore: true }} to={endpoint('/trips/new',{destination:label})}>{text}<small>{t("Lên lịch")}</small></Link>}
        <a href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lon}`} target="_blank" rel="noreferrer" aria-label={t('Mở bản đồ')+' '+label}>
          <ArrowUpRight size={18}/>
        </a>
      </div>;
    })}

  </section>{international}</>;
}

// Meeting points stay editable. Only copy the area name, never a directory
// identifier or its reference coordinates, into the current conversation.
export function AreaMatches({query,suggest,hasPlaces=false,lookup,venues}:{
  venues: readonly {destination?:string}[];
  query:string;hasPlaces?:boolean;suggest:(name:string)=>void;lookup:ReturnType<typeof useDestinationDirectory>;
}){
  const {directory,term,enabled}=lookup;
  const t=useTranslate();
  if(!directory || !enabled)return null;
  // Keep an exact town or alias available alongside attractions in that town.
  // Broader suggestions should not displace a matching landmark.
  const labels=directory.findDestinations(term,'',3)
    .filter(place=>!hasPlaces || place.terms.includes(term))
    .map(place=>
      place.name===place.area ? place.name : place.name+', '+place.area);
  const towns=directory.catalogTowns(query,venues);
  // A city can have the same name as the whole region. Keep narrower
  // choices visible alongside venues in that city, even after a GPS fix.
  if(!towns.length && labels.includes(query))return null;
  const choices=[...new Set([...towns,...labels])].filter(label=>label!==query).slice(0,3);
  if(!choices.length)return null;
  return <div className="tm-area-matches">
    <small>{t('Tìm theo khu vực')}</small>
    {choices.map(label=><button type="button" key={label} onClick={event=>{
      event.stopPropagation();
      suggest(label);
    }}><Search size={16} aria-hidden="true"/>{label}</button>)}
  </div>;
}
