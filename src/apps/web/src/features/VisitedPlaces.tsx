import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useTranslate} from '@/lib/language';
import {visitList} from './visitList';

export function VisitList({info,partial}:{info:{
  places:{id:string;name:string;destination:string}[];
  timeline?:{placeId:string|null}[];
};partial?:boolean}){
  const t=useTranslate();
  const route=visitList(info);
  const [returnId,select]=useState('');
  const visited=new Set(info.timeline?.map(visit=>visit.placeId));
  const options=info.places.filter(place=>visited.has(place.id));
  const first=options.find(place=>place.id===returnId)??options[0];
  if(!route)return null;
  const download=()=>{
    const url=URL.createObjectURL(new Blob(['\ufeff',route],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;
    link.download='TripMate.txt';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  return <section className="tm-stack">
    {(partial || info.timeline?.some(v=>!v.placeId || !options.some(p=>p.id===v.placeId))) &&
      <small>{t('Chỉ gồm những lần ghé đã tải và xác định được địa điểm.')}</small>}
    {first && <>
      <label>{t('Nơi muốn quay lại')}
        <select value={first.id} onChange={e=>select(e.target.value)}>
          {options.map(place=><option key={place.id} value={place.id}>{place.name} · {place.destination}</option>)}
        </select>
      </label>
      <Link className="tm-button tm-primary" to="/trips/new" state={{place:{id:first.id,name:first.name,destination:first.destination}}}>
        {t('Tạo chuyến đi với địa điểm này')}
      </Link>
    </>}
    <button type="button" className="tm-button" onClick={download}>{t('Tải danh sách nơi đã ghé')}</button>
    <small>{t('Tệp văn bản chỉ gồm tên địa điểm theo thứ tự bạn đã xác nhận. Lưu ở nơi riêng tư.')}</small>
  </section>;
}
