import {useState} from 'react';
import {Check,Copy,MapPin} from 'lucide-react';
import {useLanguage,useTranslate} from '@/lib/language';
import {roadEnabled,roadPath} from '@/lib/roadStore';
import {circuits} from './cityPlans';
import './travel-fallback.css';

// These examples are part of the web bundle. During a service interruption
// they never resolve member profiles, bookmarks, guide IDs or remote media.
const covers:Record<string,string>={hoian:'hoi-an-evening',dalat:'da-lat',danang:'son-tra',hue:'dai-noi',phuquoc:'bai-sao'};
const routes=Object.keys(covers).flatMap(key=>circuits.filter(row=>row.key===key && !row.mode));
export function TravelFallback({member=false}:{member?:boolean}){
  const en=useLanguage(s=>s.language==='en');
  const t=useTranslate();
  const [choice,select]=useState(routes[0]);
  const [day,pick]=useState(0);
  const [copied,setCopied]=useState<{text:string;manual:boolean}>();
  const text=[choice.city+' · TripMate',...choice.days.flatMap((stops,index)=>[
    (en?'Day ':'Ngày ')+(index+1),...stops.map(([,time,,title])=>time+'  '+title)])].join('\n');
  const copy=async()=>{
    try{await navigator.clipboard.writeText(text);setCopied({text,manual:false})}
    catch{setCopied({text,manual:true})}
  };
  const title=en?'Itinerary ideas':'Lịch trình tham khảo';
  return <section className="tm-travel-fallback" aria-label={title}>
    {member && roadEnabled && <a className="tm-inline-action" href={roadPath}>{t('Mở bản đã tải')}</a>}
    <header><strong>{title}</strong>
      <select aria-label={en?'Destination':'Điểm đến'} value={choice.key} onChange={event=>{
        const next=routes.find(row=>row.key===event.target.value);
        if(next){select(next);pick(0);setCopied(undefined)}
      }}>{routes.map(row=><option key={row.key} value={row.key}>{row.city}</option>)}</select>
    </header>
    <div className="tm-fallback-cover">
      <img src={'/assets/catalog/'+covers[choice.key]+'.webp'} alt=""/>
      <div><span><MapPin size={14} aria-hidden/>{choice.city}</span><h2>{t(choice.name)}</h2></div>
    </div>
    <div className="tm-fallback-days" role="group" aria-label={en?'Day of trip':'Ngày đi'}>
      {choice.days.map((_,index)=><button key={index} type="button" aria-pressed={day===index} onClick={()=>pick(index)}>
        {en?'Day ':'Ngày '}{index+1}</button>)}
    </div>
    <ol>{choice.days[day].map(([,time,minutes,stop])=><li key={time}>
      <time>{time}</time><span>{stop}<small>{minutes} {t('phút')}</small></span>
    </li>)}</ol>
    <button type="button" className="tm-inline-action" onClick={()=>void copy()}>
      {copied?.text===text && !copied.manual?<><Check size={16}/>{en?'Copied':'Đã sao chép'}</>:<><Copy size={16}/>{en?'Copy itinerary':'Sao chép lịch trình'}</>}
    </button>
    {copied?.text===text && copied.manual && <textarea readOnly aria-label={title} value={text} onFocus={e=>e.target.select()}/>}
    <small>{en?'A sample by TripMate. Check opening hours before you go.':'Lịch mẫu do TripMate gợi ý. Bạn nhớ kiểm tra giờ mở cửa trước khi đi.'}</small>
  </section>;
}
