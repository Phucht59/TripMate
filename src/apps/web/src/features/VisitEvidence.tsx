import {CafeFacts,cafeListing} from './CafeFacts';
import {Clock3,Ticket,Utensils} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useLanguage} from '@/lib/language';
import {useResource} from '@/lib/api';
import {noVisitEvidence,sourceLink,visitReliability,type VisitSource} from './visitReliability';
import {proofs} from './placeVerification';
import './visitEvidence.css';

export function VisitEvidence({place,arrival='',limit='',compare=false,pinOnly=false,meal=false}:{
  place:VisitSource;arrival?:string;limit?:string;compare?:boolean;pinOnly?:boolean;meal?:boolean;
}){
  const en=useLanguage(s=>s.language==='en');
  const result=visitReliability(place,arrival,meal?'':limit);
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
  const id='id' in place && typeof place.id==='string'?place.id:'';
  const local=cafeListing(id) && noVisitEvidence(place);
  return <div className="tm-visit-evidence">
    {local && <CafeFacts id={id} arrival={arrival} limit={limit}/>}
    {!pinOnly && !local && (['hours','admission'] as const).map(name=>{
      if(meal && name==='admission')return <div key="serving" data-field="serving" data-state="missing">
        <strong><Utensils size={15} aria-hidden/>{en?'Price per serving':'Giá mỗi phần'}</strong>
        <span data-fit="unknown">{en?'Price unknown':'Chưa rõ giá'}</span>
      </div>;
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
    {compare && pinLink && <small><a target="_blank" rel="noopener noreferrer" href={pinLink.href}>
      {en?'Pin':'Ghim'} · {pinLink.hostname==='www.openstreetmap.org'?'OpenStreetMap':
        pinLink.hostname==='en.wikivoyage.org'?'Wikivoyage':pinLink.hostname} ↗</a>
      {pins.checkedAt && ' · '+date(pins.checkedAt)}</small>}
  </div>;
}

export function useComparisonPlace(id:string | undefined){
  const place=useResource<VisitSource & {id:string}>(id?'/v1/places/'+id:null);
  const data=id && place.data?.id===id?place.data:undefined;
  return {loading:place.loading,refresh:place.refresh,data,missing:noVisitEvidence(data)};
}

export function CompareEvidence({place,arrival,limit,sharedMissing,meal}:{
  place:ReturnType<typeof useComparisonPlace>;arrival:string;limit:string;sharedMissing:boolean;meal:boolean;
}){
  const en=useLanguage(s=>s.language==='en');
  if(place.loading)return <small role="status">{en?'Checking sources…':'Đang kiểm tra nguồn…'}</small>;
  if(!place.data)return <div role="status">
    {meal?(en?'Hours and menu prices unknown.':'Chưa rõ giờ mở cửa và giá món.'):en?'Hours and admission unconfirmed.':'Chưa xác nhận giờ mở cửa và phí vào cửa.'}{' '}
    <button type="button" className="tm-inline-action" onClick={place.refresh}>{en?'Try again':'Thử lại'}</button>
  </div>;
  const id=place.data.id;
  return <div className="tm-compare-evidence" data-place={id}>
    <VisitEvidence place={place.data} arrival={arrival} limit={limit} compare pinOnly={sharedMissing} meal={meal}/>
    <Link className="tm-inline-action" to={'/places/'+id+'?chapter=questions'} state={{fromExplore:true}}
      aria-label={en?'Check community Q&A':'Xem hỏi đáp tại đây'}>
      {en?'Q&A':'Hỏi đáp'}
    </Link>
  </div>;
}
