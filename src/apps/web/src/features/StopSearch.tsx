import { useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { useTranslate } from '@/lib/language';
import type { Point } from './driving';

export function parsePin(text:string):Point|undefined{
  const pair=text.trim().split(/[,;]/);
  if(pair.length!==2 || !pair.every(n=>/^[+-]?\d+(?:\.\d+)?$/.test(n.trim())))return;
  const point=pair.map(Number);
  if(hasCoordinates(point) && Math.abs(point[0])<=85)return point;
}

type Match={label:string;point:Point};
type Feature={geometry?:{coordinates?:number[]};properties?:Record<string,string>};
export async function searchPlaces(address:string):Promise<Match[]>{
  const endpoint=import.meta.env.VITE_GEOCODING_URL || 'https://photon.komoot.io/api/';
  const res=await fetch(endpoint+'?'+new URLSearchParams({q:address,limit:'5'}),{
    signal:AbortSignal.timeout(12000),credentials:'omit',referrerPolicy:'origin'
  });
  if(!res.ok)throw Error('Search unavailable');
  const data:{features:Feature[]}=await res.json();
  return data.features.flatMap(({properties:p,geometry})=>{
    const [lon,lat]=geometry?.coordinates??[];
    const point=[lat,lon];
    if(!p||!hasCoordinates(point)||Math.abs(lat)>85)return [];
    const street=[p.housenumber,p.street].filter(Boolean).join(' ');
    const label=[...new Set([p.name,street,p.district,p.city,p.state,p.country].filter(Boolean))].join(', ');
    return label?[{label,point}]:[];
  });
}

export function StopSearch({address,pick}:{address:string;pick:(label:string,coords:Point)=>void}){
  const t=useTranslate();
  const [items,setItems]=useState<Match[]>();
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  const find=async()=>{
    setBusy(true);setFailed(false);
    try{
      setItems(await searchPlaces(address));
    }catch{setFailed(true);}finally{setBusy(false);}
  };
  return <div className="tm-stop-search">
    <div className="tm-actions"><button type="button" className="tm-inline-action" disabled={busy} onClick={find}><Search size={17}/>{t(busy?'Đang tìm…':'Tìm địa chỉ')}</button>
    <details><summary>{t('Mở bên ngoài')}</summary><a target="_blank" rel="noreferrer" className="tm-inline-action" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(address)}>Google Maps ↗</a></details></div>
    <small>{t('Tìm qua Photon hoặc nhập vĩ độ, kinh độ. Tọa độ đã lưu được chia sẻ trong chuyến.')}</small>
    {failed?<small role="alert">{t('Không thể tìm lúc này. Thử lại hoặc nhập tọa độ.')}</small>:
      items?.length===0?<small role="status">{t('Không tìm thấy. Thêm tên thành phố hoặc nhập tọa độ.')}</small>:
      items?.map(({point,label},i)=><button className="tm-stop-match" key={i} type="button" onClick={()=>pick(label.slice(0,120).trim(),point)}>
        <MapPin size={17}/><span>{label}<small>{point.join(', ')}</small></span>
      </button>)}
  </div>;
}
