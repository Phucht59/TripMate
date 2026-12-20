import { ArrowUpRight, MapPin } from 'lucide-react';
import { useTranslate } from '@/lib/language';

export function MeetingPointLink({name}: {name:string}) {
  const t = useTranslate();
  const params = new URLSearchParams({api:'1', query:name});
  return <a className="tm-comment-map" rel="noreferrer" target="_blank"
    href={'https://www.google.com/maps/search/?' + params}
    aria-label={t("Tìm trên Google Maps") + ' · ' + name}>
    <MapPin size={15}/><span>{name}</span><ArrowUpRight size={14}/>
  </a>;
}
