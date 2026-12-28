import {Clock3,Ticket} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useLanguage} from '@/lib/language';
import {useResource} from '@/lib/api';
import {sourceLink,visitReliability,type VisitSource} from './visitReliability';
import {proofs} from './placeVerification';
import './visitEvidence.css';

export function VisitEvidence({place,arrival='',limit='',compare=false}:{
  place:VisitSource;arrival?:string;limit?:string;compare?:boolean;
}){
  const en=useLanguage(s=>s.language==='en');
  const result=visitReliability(place,arrival,limit);
  const reasons=en?{
    checked:'Checked',missing:'Unconfirmed',unverified:'Unconfirmed source',
    stale:'Unconfirmed · Check expired',disputed:'Unconfirmed · Under review',undated:'Unconfirmed · No valid check date',
  }:{
    checked:'Đã kiểm tra',missing:'Chưa xác nhận',unverified:'Chưa xác nhận nguồn',
    stale:'Chưa xác nhận · Quá hạn kiểm tra',disputed:'Chưa xác nhận · Đang kiểm tra lại',undated:'Chưa xác nhận · Thiếu ngày kiểm tra hợp lệ',
  };
  const hours=en?{unknown:'Cannot confirm at ',inside:'Within listed hours at ',outside:'Outside listed hours at '}:
    {unknown:'Chưa rõ có mở lúc ',inside:'Trong khung giờ đã ghi lúc ',outside:'Ngoài khung giờ đã ghi lúc '};
  const cost=en?{unknown:'Cannot compare to this limit',within:'Within the limit',over:'Above the limit',depends:'Depends on ticket type'}:
    {unknown:'Chưa đủ dữ liệu để so mức chi',within:'Trong mức chi',over:'Vượt mức chi',depends:'Tùy loại vé'};
  const {coordinates:pins,hours:hourProof}=proofs(place),pinLink=sourceLink(pins);
  const date=(stamp:string)=>stamp.split('-').reverse().join('/');
  return <div className="tm-visit-evidence">
    {(['hours','admission'] as const).map(name=>{
      const item=result[name];
      const isHours=name==='hours';
      const conflict=isHours && item.state==='disputed' && hourProof.sources?.length===2 ? hourProof.sources:undefined;
      const Icon=isHours?Clock3:Ticket;
      const fit=isHours?result.openAtArrival:result.withinBudget;
      const label=isHours?(en?'Opening hours':'Giờ mở cửa'):(en?'Admission':'Phí vào cửa');
      const criteria=isHours?arrival:limit;
      const absent=item.state==='missing' && !item.link && !item.checkedAt && !item.editorial;
      return <div key={name} data-field={name} data-state={item.state}>
        <strong><Icon size={15} aria-hidden/>{label}</strong>
        {(!absent || !criteria) && <span>{conflict?(en?'Unconfirmed · Sources list different hours':'Chưa xác nhận · Hai nguồn ghi giờ khác nhau')
          :item.value ?? reasons[item.state]}</span>}
        {criteria && <span data-fit={fit}>{compare && absent && fit==='unknown'
          ? (en?'Unconfirmed':'Chưa rõ')+(isHours?' · '+arrival:'')
          : isHours?hours[result.openAtArrival]+arrival:cost[result.withinBudget]}</span>}
        {conflict?conflict.map(source=>{
          const link=source.kind==='catalog'?sourceLink(source):undefined;
          return <small key={source.kind} data-hour-source={source.kind}>
            {link?<a target="_blank" rel="noopener noreferrer" href={link.href}>{link.hostname} ↗</a>:
              source.kind==='editorial'?(en?'TripMate editors':'Ban biên tập TripMate'):(en?'Venue guide':'Cẩm nang điểm đến')}
            {' · '}{en?'Checked ':'Kiểm tra '}{date(source.checkedAt)}
          </small>;
        }):!absent && <small>
          {item.link?<a target="_blank" rel="noopener noreferrer" href={item.link.href}>{item.link.hostname} ↗</a>:
            item.editorial?(en?'TripMate editors':'Ban biên tập TripMate'):(en?'No source':'Chưa có nguồn')}
          {' · '}{item.checkedAt && item.state!=='undated' ?
            (en?'Checked ':'Kiểm tra ')+date(item.checkedAt) : (en?'No check date':'Chưa có ngày kiểm tra')}
        </small>}
      </div>;
    })}
    {compare && pinLink && <small>{en?'Pin':'Ghim'} · <a target="_blank" rel="noopener noreferrer" href={pinLink.href}>{pinLink.hostname} ↗</a>
      {pins.checkedAt && ' · '+date(pins.checkedAt)}</small>}
  </div>;
}

export function CompareEvidence({id,arrival,limit}:{id:string;arrival:string;limit:string}){
  const en=useLanguage(s=>s.language==='en');
  // Read only the two open cards. Switching cards discards the previous facts.
  const place=useResource<VisitSource & {id:string}>('/v1/places/'+id);
  if(place.loading)return <small role="status">{en?'Checking sources…':'Đang kiểm tra nguồn…'}</small>;
  if(!place.data || place.data.id!==id)return <div role="status">
    {en?'Hours and admission unconfirmed.':'Chưa xác nhận giờ mở cửa và phí vào cửa.'}{' '}
    <button type="button" className="tm-inline-action" onClick={place.refresh}>{en?'Try again':'Thử lại'}</button>
  </div>;
  return <div className="tm-compare-evidence" data-place={id}>
    <VisitEvidence place={place.data} arrival={arrival} limit={limit} compare/>
    <Link className="tm-inline-action" to={'/places/'+id+'?chapter=questions'} state={{fromExplore:true}}
      aria-label={en?'Check community Q&A':'Xem hỏi đáp tại đây'}>
      {en?'Q&A':'Hỏi đáp'}
    </Link>
  </div>;
}
