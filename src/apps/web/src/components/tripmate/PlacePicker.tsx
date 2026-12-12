import { MapPin } from 'lucide-react';

export type CatalogPlace = { id: string; name: string; destination: string; category: string; region: string; photo: string };

export function PlacePicker({ choices, selected, change, max = 8 }: {
  choices: CatalogPlace[]; selected: string[]; change: (ids: string[]) => void; max?: number;
}) {
  return <fieldset className="tm-placement">
    <legend>Gắn địa điểm</legend>
    <div className="tm-actions">{choices.map(place => (
      <button key={place.id} className="tm-chip" type="button" aria-pressed={selected.includes(place.id)}
        onClick={() => change(selected.includes(place.id) ? selected.filter(id => id !== place.id) : [...selected, place.id])}
        disabled={selected.length >= max && !selected.includes(place.id)}>
        <MapPin size={15} />{place.name}
      </button>
    ))}</div>
  </fieldset>;
}
