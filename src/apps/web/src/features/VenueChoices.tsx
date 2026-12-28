import {Link} from 'react-router-dom';
import {ArrowUpRight,MapPin} from 'lucide-react';
import type {PlaceNote} from '@/components/tripmate/PlacePicker';
import {companionEnabled} from '@/lib/companion';
import {useLanguage} from '@/lib/language';
import './venueChoices.css';

export function VenueChoices({note,parent,detail=false}:{note:PlaceNote;parent:string;detail?:boolean}){
  const en=useLanguage(s=>s.language==='en');
  if(!companionEnabled || !note.venues?.length)return null;
  return <div className="tm-venue-choices" role="group" aria-label={en?'Venues in this story':'Địa điểm trong bài'}>
    {note.venues.map(venue=>{
      const missing=en?'No separate map pin':'Chưa có ghim riêng';
      const path=venue.placeId?'/places/'+encodeURIComponent(venue.placeId):
        venue.noteId && (!detail || venue.noteId!==note.id)?
          '/places/'+encodeURIComponent(parent)+'?note='+encodeURIComponent(venue.noteId):null;
      if(!path)return <span key={venue.name}>{!detail && venue.name+' · '}{missing}</span>;
      return <Link key={venue.name} to={path} state={detail?undefined:{fromExplore:true}}>
        {venue.placeId && <MapPin size={15} aria-hidden/>}
        <span>{venue.name}{!venue.placeId && <small>{missing}</small>}</span>
        <ArrowUpRight size={16} aria-hidden/>
      </Link>;
    })}
  </div>;
}
