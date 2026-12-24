import {useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {Link} from 'react-router-dom';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {Message} from '@/components/tripmate/Controls';
import {useResource} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import {usePageHidden} from '@/lib/pageVisibility';

type Facts=Pick<CatalogPlace,'name'|'category'|'destination'> & {
  hours:string|null;admission:string|null;checkedAt:string|null;visitorSource?:string;
};

function Option({id,postId}:{id:string;postId:string}){
  const t=useTranslate();
  const query=useResource<Facts>('/v1/places/'+id);
  const place=query.data;
  return <section>
    <Message error={query.error} loading={query.loading} retry={query.refresh}/>
    {place && <>
      <div><Link to={'/places/'+id} state={{fromPostId:postId,viaDetail:true}}>{place.name}</Link>
      <small>{place.destination} · {t(place.category)}</small></div>
      <dl>
        <dt>{t('Giờ mở cửa')}</dt><dd>{place.hours || t('Chưa rõ giờ mở cửa')}</dd>
        <dt>{t('Giá vé')}</dt><dd>{place.admission || t('Chưa rõ giá')}</dd>
      </dl>
      {place.visitorSource && <a href={place.visitorSource} target="_blank" rel="noreferrer">{t('Nguồn')}
        {place.checkedAt && ' · '+place.checkedAt.split('-').reverse().join('/')}</a>}
    </>}
  </section>;
}

export function QuestionComparison({places,postId}:{places:CatalogPlace[];postId:string}){
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  const [pair,setPair]=useState(()=>places.slice(0,2).map(item=>item.id));
  const hidden=usePageHidden();
  return <details className="tm-question-compare" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>{t('So sánh địa điểm')}</summary>
    {open && !hidden && <>
      <div>{pair.map((id,i)=><div key={i}>
        {places.length>2 && <label>
          <span aria-hidden="true">{t('Địa điểm')} {i+1}</span><ChevronDown size={16} aria-hidden="true"/>
          <select aria-label={t('Địa điểm')+' '+(i+1)} value={id}
          onChange={event=>setPair(pair.map((previous,j)=>i===j?event.target.value:previous))}>
          {places.map(p=><option value={p.id} key={p.id} disabled={p.id===pair[1-i]}>{p.name}</option>)}
          </select>
        </label>}
        <Option key={id} id={id} postId={postId}/>
      </div>)}</div>
      <small>{t('Giờ và giá có thể thay đổi. Kiểm tra lại trước khi đi.')}</small>
    </>}
  </details>;
}
