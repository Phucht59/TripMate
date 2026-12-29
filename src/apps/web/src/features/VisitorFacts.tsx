import {Clock3,MapPin,Ticket} from 'lucide-react';
import type {ReactNode} from 'react';
import {useLanguage} from '@/lib/language';
import {companionEnabled} from '@/lib/companion';
import {hasCoordinates} from '@/lib/placeCoordinates';
import {factState,proofs,type VisitorPlace,type Evidence} from './placeVerification';

export function VisitorFacts({place}:{place:VisitorPlace}){
  const en=useLanguage(s=>s.language==='en');
  const sources=proofs(place);
  const states=en?{checked:'Checked',undated:'No check date',unverified:'Unverified source',stale:'Recheck before visiting',disputed:'Under review'}:
    {checked:'Đã kiểm',undated:'Chưa có ngày kiểm',unverified:'Chưa xác minh nguồn',stale:'Đã quá hạn kiểm tra',disputed:'Đang kiểm tra lại'};
  function row(field:string,label:string,value:string|null,proof:Evidence,icon:ReactNode){
    const state=factState(value,proof);
    if(state==='missing')return null;
    return <div className="tm-visitor-fact" data-fact={field} data-state={state}>
      <dt>{icon}{label}</dt>
      <dd>{value && <span>{value}</span>}
        <small>{states[state]}{proof.checkedAt && state!=='undated' && ' · '+proof.checkedAt.split('-').reverse().join('/')}</small>
        {companionEnabled && field==='hours' && state==='disputed' && sources.hours.sources?.length===2 ?
          <small>{en?'Two sources list different hours':'Hai nguồn ghi giờ khác nhau'}</small> :
          proof.link ? <a href={proof.link} target="_blank" rel="noopener noreferrer">{new URL(proof.link).hostname} ↗</a> :
          <small>{proof.editorial?(en?'TripMate editorial team':'Ban biên tập TripMate'):(en?'No source yet':'Chưa có nguồn')}</small>}
      </dd>
    </div>;
  }
  const missingHours=factState(place.hours,sources.hours)==='missing';
  const missingPrice=factState(place.admission,sources.admission)==='missing';
  const missing=missingHours && missingPrice ? (en?'Hours and admission are unconfirmed.':'Chưa xác nhận giờ mở cửa và giá vé.')
    : missingHours ? (en?'Opening hours are unconfirmed.':'Chưa xác nhận giờ mở cửa.')
    : missingPrice ? (en?'Admission is unconfirmed.':'Chưa xác nhận giá vé.') : null;
  return <>
    {missing && <p className="tm-visit-missing">{missing}</p>}
    <dl>
    {row('hours',en?'Opening hours':'Giờ mở cửa',place.hours,sources.hours,<Clock3 size={17}/>)}
    {row('admission',en?'Cost':'Chi phí',place.admission,sources.admission,<Ticket size={17}/>)}
    {row('coordinates',en?'Coordinates':'Tọa độ',hasCoordinates(place.coordinates)?place.coordinates.join(', '):null,sources.coordinates,<MapPin size={17}/>)}
    {place.entrance && sources.entrance && row('entrance',place.entrance.kind==='pier'?(en?'Landing':'Bến vào'):(en?'Entrance':'Lối vào'),
      place.entrance.label+' · '+place.entrance.coordinates.join(', '),sources.entrance,<MapPin size={17}/>)}
    </dl>
  </>;
}
