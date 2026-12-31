import { useTranslate } from '@/lib/language';
import { MapPin } from 'lucide-react';

export type PlaceNote = { venues?:{name:string;placeId?:string;noteId?:string}[];topic?:string; scope?:'area'|'here'; photoSrc?:string; revision?:number; mention?:string; options?:{id:string;name:string}[]; idea?:string; id:string; subject:string; text:string; source:string; checkedAt:string };
export type CatalogPlace = { photoCredit?:{title:string;author:string;license:string;url:string}; country?:string;countryCode?:string;timezone?:string;lead?:string;nearby?:{anchor:string;origin?:{id:string;photo:string;coordinates?:[number,number]|null};meters:number;bearing?:number};match?:PlaceNote;feature?:{subject:string;excerpt:string;thumbnail?:string;title:string;topic:string;noteId:string;order:number}; id: string; aliases?: string[]; name: string; destination: string; category: string; region: string; photo: string; coordinates?: [number, number] | null };

export function PlacePicker({ choices, selected, change, max = 8 }: {
  choices: CatalogPlace[]; selected: string[]; change: (ids: string[]) => void; max?: number;
}) {
  const t = useTranslate();
  return <fieldset className="tm-placement">
    <legend>{t("Gắn địa điểm")}</legend>
    <div className="tm-actions">{choices.map(place => (
      <button key={place.id} className="tm-chip" type="button" aria-pressed={selected.includes(place.id)}
        onClick={() => change(selected.includes(place.id) ? selected.filter(id => id !== place.id) : [...selected, place.id])}
        disabled={selected.length >= max && !selected.includes(place.id)}>
        <MapPin size={15} />{place.name}
      </button>
    ))}</div>
  </fieldset>;
}
