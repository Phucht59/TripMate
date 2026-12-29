import {useEffect,useRef,useState} from 'react';
import {useLanguage,useTranslate} from '@/lib/language';
import {companionEnabled} from '@/lib/companion';
import {readOutlook,type WeatherReading} from './assistant/outlook';

// Optional, public demo bulletin. Match on the device. No coordinates,
// date, trip or account information is sent as part of this request.
export function LocalOutlook({place,date,clock,zone}:{place:string;date:string;clock:Date;zone:string}){
  const t=useTranslate();
  const en=useLanguage(state=>state.language==='en');
  const [state,set]=useState<'idle'|'pending'|'failed'|WeatherReading>('idle');
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>{active.current?.abort();active.current=null},[]);
  useEffect(()=>{
    if(typeof state==='string' || state.state!=='valid')return;
    const timer=window.setTimeout(()=>set(previous=>previous===state?
      {state:'expired',issuedAt:state.issuedAt}:previous),Math.max(0,state.expiresAt-Date.now()));
    return ()=>window.clearTimeout(timer);
  },[state]);
  async function check(){
    if(active.current)return;
    const controller=new AbortController();
    active.current=controller;
    set('pending');
    const timer=setTimeout(()=>controller.abort(),4000);
    try{
      const result=await fetch('/assets/catalog/outlook.json',{
        credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,
      });
      if(!result.ok || !result.headers.get('content-type')?.startsWith('application/json'))throw Error();
      const items:unknown=await result.json();
      if(!Array.isArray(items) || items.length>100)throw Error();
      if(active.current===controller)set(readOutlook(items,place,date,Date.now()));
    }catch{
      if(active.current===controller)set('failed');
    }finally{
      clearTimeout(timer);
      if(active.current===controller)active.current=null;
    }
  }
  const reading=typeof state==='object' ? state : undefined;
  const now=clock.getTime();
  const fresh=reading?.state==='valid' && reading.expiresAt>now;
  const stamp=reading && 'issuedAt' in reading && <time dateTime={new Date(reading.issuedAt).toISOString()}>
    {new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(reading.issuedAt)}
  </time>;
  return <>
    <small role="status">{state==='pending'?t('Đang tải…'):
      state==='failed'?t('Chưa tải được bản tin. Bạn vẫn có thể chọn phương án khi mưa.'):
      fresh?<>{t('Bản tin mô phỏng · Khả năng mưa')} {reading.rainPercent}% · {t('Cập nhật lúc')} {stamp} · {zone}
        {companionEnabled && (en?' · TripMate sample, no live observations.':' · Dữ liệu mẫu TripMate, chưa xác minh thời tiết thực tế.')}</>:
      companionEnabled && reading?.state==='conflict'?
        (en?'Multiple TripMate samples overlap. Check the weather directly.':'Các bản tin mẫu TripMate trùng thời điểm. Hãy kiểm tra thời tiết tại chỗ.'):
      companionEnabled && stamp?<>{en?'TripMate sample expired. Issued':'Bản tin mẫu TripMate đã hết hạn. Phát lúc'} {stamp} · {zone}
        {' · '}{t('Chưa có dự báo thời tiết cho điểm này.')}</>:
      t('Chưa có dự báo thời tiết cho điểm này.')}</small>
    <button className="tm-inline-action" type="button" disabled={state==='pending'} onClick={check}>
      {state==='failed'?t('Thử lại'):t('Kiểm tra bản tin mô phỏng')}
    </button>
  </>;
}
