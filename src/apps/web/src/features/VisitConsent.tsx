import {useState} from 'react';
import {Link} from 'react-router-dom';
import {relatedIdeas,visitsFor,type suggestion} from '@tripmate/api-contract/journey';
import type {z} from 'zod';
import {useLanguage,useTranslate} from '@/lib/language';
import type {Stop,TripResult} from './journey';

type Choice=Pick<z.infer<typeof suggestion>,'id'|'placeId'|'title'|'editorial'|'coordinates'>;

export function VisitConsent({visits,tripId,similar,checked,disabled,change}:{
  visits:Stop[];tripId:string;similar?:boolean;checked:boolean;disabled:boolean;change:(checked:boolean)=>void;
}){
  const t=useTranslate();
  const language=useLanguage(s=>s.language);
  if(!visits.length)return null;
  const format=new Intl.DateTimeFormat(language==='vi'?'vi-VN':'en-GB',{dateStyle:'medium',timeZone:'UTC'});
  return <div className="tm-existing-visits">
    <strong>{t(similar?'Có thể trùng với':'Đã có trong chuyến')}</strong>
    {visits.map(stop=><Link key={stop.id} to={'/trips/'+tripId+'/planner?stop='+stop.id} className="tm-inline-action">
      {stop.title} · {stop.date?format.format(new Date(stop.date)):stop.dayIndex?t('Ngày')+' '+stop.dayIndex:t('Đã trong Ý tưởng')}
      {stop.time && ' · '+stop.time}
    </Link>)}
    <label className="tm-check-row">
      <input type="checkbox" name={similar?'keepSeparate':'repeatVisit'} checked={checked} disabled={disabled}
        onChange={e=>change(e.target.checked)}/>
      <span>{t(similar?'Vẫn thêm thành điểm riêng':'Thêm lần ghé khác')}</span>
    </label>
  </div>;
}

// Consent belongs to a specific proposal and plan revision, never to the whole list.
export function useProposalVisits(data?:TripResult){
  const [approved,setApproved]=useState<Record<string,string>>({});
  return (row:Choice,busy:boolean)=>{
    const exact=visitsFor(data?.activities??[],row.placeId,undefined,row.editorial);
    const matches=exact.length?exact:data?.activities.filter(stop=>relatedIdeas(stop,row))??[];
    const token=JSON.stringify([data?.trip.id,data?.trip.revision,row.id,matches.map(stop=>stop.id)]);
    const confirmed=approved[row.id]===token;
    return {
      blocked:!data || (!!matches.length && !confirmed),
      repeatOf:exact[0]?.id,
      notice:data && !!matches.length && <VisitConsent visits={matches} tripId={data.trip.id} similar={!exact.length}
        checked={confirmed} disabled={busy} change={value=>setApproved(old=>({...old,[row.id]:value?token:''}))}/>,
    };
  };
}
